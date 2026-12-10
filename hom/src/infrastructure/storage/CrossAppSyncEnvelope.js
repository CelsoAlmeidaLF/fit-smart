// @ts-nocheck
import { VaultCipher } from './IndexedDbVaultStore.js';
/**
 * Protocolo de Sincronização Cross-App Independente de Origem (Fit Força <-> Fit Smart)
 * Permite trocar peso corporal e sessões de treino entre os dois apps mesmo quando
 * executam em origens isoladas (Capacitor / Play Store / domínios diferentes),
 * garantindo integridade via SHA-256 e confidencialidade opcional via AES-256-GCM.
 * Fonte canônica: stk-fit-core
 */
export const CROSS_APP_SCHEMA = 'stk-fitness-sync-v1';
const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
function safeJsonParse(txt) {
    return JSON.parse(txt, (key, value) => (DANGEROUS_KEYS.has(key) ? undefined : value));
}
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
        const envelope = typeof input === 'string' ? safeJsonParse(input) : input;
        if (!envelope || typeof envelope !== 'object' || envelope.schema !== CROSS_APP_SCHEMA) {
            throw new Error('Arquivo não é um pacote de sincronização Fit Systekna válido.');
        }
        if (envelope.source !== 'fit-force' && envelope.source !== 'fit-smart') {
            throw new Error('Origem do pacote de sincronização inválida.');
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
        }
        else {
            payload = envelope.payload;
            checksum = envelope.checksum;
        }
        if (!payload || typeof payload !== 'object') {
            throw new Error('Conteúdo do pacote de sincronização está ausente ou inválido.');
        }
        if (typeof checksum !== 'string' || !checksum.trim()) {
            throw new Error('Pacote de sincronização sem checksum de integridade.');
        }
        const expected = await sha256Hex(JSON.stringify(payload));
        if (checksum !== expected) {
            throw new Error('Falha na verificação de integridade (checksum divergente).');
        }
        const rawWeight = Number(payload.weightKg);
        const weightKg = Number.isFinite(rawWeight) && rawWeight >= 20 && rawWeight <= 400 ? rawWeight : null;
        const rawWorkouts = Array.isArray(payload.workouts) ? payload.workouts : [];
        const workouts = rawWorkouts
            .filter(w => w && typeof w === 'object' && w.id != null && typeof w.d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(w.d))
            .map(w => ({
            id: String(w.id).slice(0, 80),
            d: w.d,
            ts: Number.isFinite(Number(w.ts)) ? Number(w.ts) : Date.now(),
            tipo: String(w.tipo || 'Musculação · Fit Força').slice(0, 120),
            ic: String(w.ic || 'dumb').slice(0, 40),
            min: Math.max(0, Math.min(1440, Math.round(Number(w.min) || 0))),
            kcal: Math.max(0, Math.min(10000, Math.round(Number(w.kcal) || 0))),
            src: String(w.src || envelope.source).slice(0, 40)
        }));
        return {
            schema: envelope.schema,
            source: envelope.source,
            exportedAt: envelope.exportedAt,
            encrypted: !!envelope.encrypted,
            weightKg,
            workouts
        };
    }
    /**
     * Mescla treinos sincronizados sem duplicar IDs (idempotente).
     */
    static mergeWorkouts(existingWorkouts = [], incomingWorkouts = []) {
        const result = Array.isArray(existingWorkouts) ? existingWorkouts.slice() : [];
        const incoming = Array.isArray(incomingWorkouts) ? incomingWorkouts : [];
        let added = 0;
        let updated = 0;
        for (const item of incoming) {
            if (!item || typeof item !== 'object' || item.id == null)
                continue;
            const rawId = String(item.id);
            const syncId = rawId.startsWith('ff-') ? rawId : 'ff-' + rawId;
            const normalized = {
                id: syncId,
                d: String(item.d || ''),
                ts: Number.isFinite(Number(item.ts)) ? Number(item.ts) : Date.now(),
                tipo: String(item.tipo || 'Musculação · Fit Força'),
                ic: String(item.ic || 'dumb'),
                min: Math.max(0, Math.round(Number(item.min) || 0)),
                kcal: Math.max(0, Math.round(Number(item.kcal) || 0)),
                src: String(item.src || 'fit-force')
            };
            const idx = result.findIndex(x => x && (x.id === syncId || x.id === rawId));
            if (idx >= 0) {
                const currentTs = Number(result[idx].ts) || 0;
                if (normalized.ts >= currentTs) {
                    result[idx] = { ...result[idx], ...normalized, id: result[idx].id };
                    updated++;
                }
            }
            else {
                result.push(normalized);
                added++;
            }
        }
        return { workouts: result, added, updated };
    }
}
