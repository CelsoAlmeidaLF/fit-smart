// @ts-nocheck
import { IFitSmartStoragePort } from '../../domain/ports/IFitSmartStoragePort.js';
import { FormatUtils } from '../../domain/utils/FormatUtils.js';
import { WeightModel } from '../../domain/models/WeightModel.js';
import { FOOD_DATABASE } from '../../domain/catalogs/FoodCatalog.js';
import { ACTIVITIES_DATABASE } from '../../domain/catalogs/ActivityCatalog.js';
import { EXS } from '../../domain/catalogs/WorkoutCatalog.js';
import { IndexedDbVaultStore } from './IndexedDbVaultStore.js';
import { CrossAppSyncEnvelope } from './CrossAppSyncEnvelope.js';
const VAULT_META_SUFFIX = '.vault-meta';
/**
 * Adaptador Canônico de Armazenamento Local-First Híbrido do Fit Smart (IndexedDB + LocalStorage)
 * Implementa IFitSmartStoragePort com migração automática, cifragem AES-256-GCM opcional
 * em repouso e protocolo de sincronização cross-app independente de origem.
 */
export class LocalStorageFitSmartAdapter extends IFitSmartStoragePort {
    constructor(storageKey = 'fit-systekna-v1', vaultStore = null) {
        super();
        this._storageKey = storageKey;
        this._vault = vaultStore || new IndexedDbVaultStore({ dbName: 'stk-fit-smart-db' });
        this._cachedState = null;
        this._passphrase = null;
        this._vaultEncrypted = this._readVaultMeta();
        this._vaultLocked = this._vaultEncrypted;
        this._writeQueue = Promise.resolve();
    }
    _enqueueVaultWrite(fn) {
        this._writeQueue = this._writeQueue.then(fn, fn).catch(err => {
            console.error('[LocalStorageFitSmartAdapter] Falha na fila de persistência IndexedDB:', err);
        });
        return this._writeQueue;
    }
    async flushVault() {
        await this._writeQueue;
    }
    async wipeAllData() {
        await this.flushVault();
        this._cachedState = null;
        this._passphrase = null;
        this._vaultEncrypted = false;
        this._vaultLocked = false;
        try {
            await this._vault.deleteKey(this._storageKey);
        }
        catch (err) {
            console.warn('[LocalStorageFitSmartAdapter] Falha ao limpar IndexedDB:', err);
        }
        if (typeof localStorage !== 'undefined') {
            localStorage.removeItem('fit_state_v1');
            localStorage.removeItem(this._storageKey);
            localStorage.removeItem(this._storageKey + '.corrompido');
            localStorage.removeItem(this._storageKey + VAULT_META_SUFFIX);
        }
        return true;
    }
    _readVaultMeta() {
        try {
            if (typeof localStorage === 'undefined')
                return false;
            const raw = localStorage.getItem(this._storageKey + VAULT_META_SUFFIX);
            return !!(raw && JSON.parse(raw).encrypted === true);
        }
        catch (_) {
            return false;
        }
    }
    _writeVaultMeta(encrypted) {
        this._vaultEncrypted = !!encrypted;
        try {
            if (typeof localStorage !== 'undefined') {
                if (encrypted) {
                    localStorage.setItem(this._storageKey + VAULT_META_SUFFIX, JSON.stringify({ encrypted: true, alg: 'AES-256-GCM' }));
                }
                else {
                    localStorage.removeItem(this._storageKey + VAULT_META_SUFFIX);
                }
            }
        }
        catch (_) { }
    }
    isVaultEncrypted() {
        return this._vaultEncrypted;
    }
    isVaultLocked() {
        return this._vaultEncrypted && this._vaultLocked;
    }
    async hydrateFromIndexedDb(passphrase = null) {
        if (passphrase)
            this._passphrase = passphrase;
        const rec = await this._vault.loadRecord(this._storageKey, this._passphrase);
        if (rec.found) {
            if (rec.locked) {
                this._vaultEncrypted = true;
                this._vaultLocked = true;
                return { hydrated: false, locked: true, encrypted: true };
            }
            this._vaultEncrypted = rec.encrypted;
            this._vaultLocked = false;
            this._applyMigrations(rec.data, true);
            this._cachedState = rec.data;
            return { hydrated: true, locked: false, encrypted: rec.encrypted, state: rec.data };
        }
        if (typeof localStorage !== 'undefined' && localStorage.getItem(this._storageKey) !== null) {
            const legacy = this.loadState();
            await this._vault.saveRecord(this._storageKey, legacy, null);
            this._cachedState = legacy;
            return { hydrated: true, migrated: true, locked: false, encrypted: false, state: legacy };
        }
        return { hydrated: false, locked: false, encrypted: false };
    }
    async enableVaultEncryption(passphrase) {
        if (!passphrase || String(passphrase).length < 4) {
            throw new Error('Informe uma senha de pelo menos 4 caracteres para o cofre.');
        }
        const current = this.loadState();
        this._passphrase = String(passphrase);
        await this._vault.saveRecord(this._storageKey, current, this._passphrase);
        this._writeVaultMeta(true);
        this._vaultLocked = false;
        this._cachedState = current;
        try {
            if (typeof localStorage !== 'undefined') {
                localStorage.setItem(this._storageKey, JSON.stringify({ __vaultProtected: true, engine: 'indexeddb-aes-gcm' }));
            }
        }
        catch (_) { }
        return true;
    }
    async unlockVault(passphrase) {
        const res = await this.hydrateFromIndexedDb(passphrase);
        if (res.locked)
            throw new Error('Senha do cofre inválida.');
        return res.state;
    }
    async disableVaultEncryption() {
        const current = this.loadState();
        this._passphrase = null;
        this._vaultLocked = false;
        this._writeVaultMeta(false);
        await this._vault.saveRecord(this._storageKey, current, null);
        this.saveState(current);
        return true;
    }
    async exportCrossAppEnvelope(passphrase = null) {
        const state = this.loadState();
        const pesos = (state.pesos || []).slice().sort((a, b) => String(a.d || '').localeCompare(String(b.d || '')));
        const latestWeight = pesos.length ? Number(pesos[pesos.length - 1].kg) : Number(state.perfil && state.perfil.ini) || null;
        return CrossAppSyncEnvelope.create({
            source: 'fit-smart',
            weightKg: latestWeight,
            workouts: (state.treinos || []).filter(t => t && t.id && t.d),
            passphrase
        });
    }
    async importCrossAppEnvelope(rawOrObj, passphrase = null) {
        const parsed = await CrossAppSyncEnvelope.parse(rawOrObj, passphrase);
        const state = this.loadState();
        const merged = CrossAppSyncEnvelope.mergeWorkouts(state.treinos || [], parsed.workouts);
        state.treinos = merged.workouts;
        if (parsed.weightKg !== null) {
            const checkKg = WeightModel.validateKg(parsed.weightKg);
            if (checkKg.ok) {
                const dayIso = typeof parsed.exportedAt === 'string' && /^\d{4}-\d{2}-\d{2}/.test(parsed.exportedAt)
                    ? parsed.exportedAt.slice(0, 10)
                    : FormatUtils.getTodayIso();
                state.pesos = WeightModel.upsert(state.pesos || [], {
                    id: FormatUtils.generateUid(),
                    d: dayIso,
                    kg: checkKg.kg
                });
            }
        }
        this.saveState(state);
        await this.flushVault();
        return {
            source: parsed.source,
            added: merged.added,
            updated: merged.updated,
            weightKg: parsed.weightKg
        };
    }
    loadState() {
        if (this._cachedState) {
            this._applyMigrations(this._cachedState, true);
            return structuredClone(this._cachedState);
        }
        let state = null;
        let hadKey = false;
        try {
            if (typeof localStorage !== 'undefined') {
                const raw = localStorage.getItem(this._storageKey);
                if (raw) {
                    hadKey = true;
                    const parsed = JSON.parse(raw);
                    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && !parsed.__vaultProtected) {
                        state = parsed;
                    }
                }
            }
        }
        catch (e) {
            console.warn('[LocalStorageFitSmartAdapter] Falha ao ler localStorage:', e);
            try {
                const raw = localStorage.getItem(this._storageKey);
                if (raw)
                    localStorage.setItem(this._storageKey + '.corrompido', raw);
            }
            catch (_) { }
        }
        if (!state) {
            state = this._createDefaultState();
        }
        this._applyMigrations(state, hadKey);
        return state;
    }
    saveState(state) {
        if (this._vaultEncrypted && !this._passphrase) {
            console.error('[LocalStorageFitSmartAdapter] Bloqueado: tentativa de salvar com cofre cifrado fechado.');
            return false;
        }
        const snapshot = structuredClone(state);
        try {
            this._cachedState = snapshot;
            if (this._vaultEncrypted && this._passphrase) {
                const pass = this._passphrase;
                this._enqueueVaultWrite(() => this._vault.saveRecord(this._storageKey, snapshot, pass));
                if (typeof localStorage !== 'undefined') {
                    localStorage.setItem(this._storageKey, JSON.stringify({ __vaultProtected: true, engine: 'indexeddb-aes-gcm' }));
                }
                return true;
            }
            if (typeof localStorage !== 'undefined') {
                localStorage.setItem(this._storageKey, JSON.stringify(snapshot));
            }
            this._enqueueVaultWrite(() => this._vault.saveRecord(this._storageKey, snapshot, null));
            return true;
        }
        catch (e) {
            if (this._vault && this._vault.isSupported()) {
                const pass = this._passphrase;
                this._enqueueVaultWrite(() => this._vault.saveRecord(this._storageKey, snapshot, pass));
                return true;
            }
            console.error('[LocalStorageFitSmartAdapter] Erro ao persistir estado:', e);
            return false;
        }
    }
    _createDefaultState() {
        const today = FormatUtils.getTodayIso();
        const mkExList = list => list.map(([n, sr]) => ({ n, sr }));
        return {
            perfil: {
                nome: '',
                alt: 170,
                nasc: '',
                ini: 80,
                meta: 75,
                sexo: 'm',
                ativ: 1.2,
                ritmo: 0.5,
                agua: 8
            },
            pesos: [],
            comidas: [],
            treinos: [],
            agua: {},
            cargas: {},
            inicio: today,
            mode: 'auto',
            alimentos: FOOD_DATABASE.map((f, i) => ({ id: 'a' + i, nome: f[0], kcal: f[1] })),
            fichas: {
                A: {
                    nome: 'Ficha A',
                    min: 50,
                    met: 3.5,
                    ex: mkExList([
                        ['Aquecimento: bicicleta ou esteira', '10 min'],
                        ['Leg press 45°', '3 × 12'],
                        ['Supino reto na máquina', '3 × 12'],
                        ['Puxada frontal', '3 × 12'],
                        ['Cadeira extensora', '3 × 12'],
                        ['Remada sentada', '3 × 12'],
                        ['Prancha abdominal', '3 × 30 s']
                    ])
                },
                B: {
                    nome: 'Ficha B',
                    min: 50,
                    met: 3.5,
                    ex: mkExList([
                        ['Aquecimento: bicicleta ou esteira', '10 min'],
                        ['Agachamento no Smith', '3 × 10'],
                        ['Mesa flexora', '3 × 12'],
                        ['Desenvolvimento na máquina', '3 × 12'],
                        ['Peck deck (voador)', '3 × 12'],
                        ['Rosca direta', '3 × 12'],
                        ['Tríceps na polia', '3 × 12'],
                        ['Abdominal na máquina', '3 × 15']
                    ])
                }
            },
            exercicios: EXS.map((e, i) => ({ id: 'e' + i, g: e[0], nome: e[1], sr: e[2] || '3 × 12' })),
            atividades: ACTIVITIES_DATABASE.map(a => ({ id: a[0], nome: a[1], met: a[2], ic: a[3] })),
            semana: [
                { t: 'des' },
                { t: 'f', id: 'A', min: 50 },
                { t: 'a', id: 'cam', min: 30 },
                { t: 'f', id: 'B', min: 50 },
                { t: 'a', id: 'cam', min: 30 },
                { t: 'f', id: 'A', min: 50 },
                { t: 'a', id: 'cam', min: 45 }
            ]
        };
    }
    _applyMigrations(state, hadKey = false) {
        if (state.onb === undefined)
            state.onb = hadKey;
        state.perfil = state.perfil || {};
        state.perfil.alt = state.perfil.alt || 170;
        state.perfil.ini = state.perfil.ini || 80;
        state.perfil.meta = state.perfil.meta || 75;
        state.perfil.sexo = state.perfil.sexo || 'm';
        state.perfil.ativ = state.perfil.ativ || 1.2;
        state.perfil.ritmo = state.perfil.ritmo || 0.5;
        state.perfil.agua = state.perfil.agua || 8;
        state.pesos = state.pesos || [];
        state.comidas = state.comidas || [];
        state.treinos = state.treinos || [];
        state.agua = state.agua || {};
        state.cargas = state.cargas || {};
        state.hcarga = state.hcarga || {};
        ['medidas', 'pressao', 'exames', 'sono', 'favs'].forEach(k => {
            if (!state[k])
                state[k] = [];
        });
        if (!state.alimentos || !state.alimentos.length) {
            state.alimentos = FOOD_DATABASE.map((f, i) => ({ id: 'a' + i, nome: f[0], kcal: f[1] }));
        }
        if (!state.atividades || !state.atividades.length) {
            state.atividades = ACTIVITIES_DATABASE.map(a => ({ id: a[0], nome: a[1], met: a[2], ic: a[3] }));
        }
        if (!state.exercicios || !state.exercicios.length) {
            state.exercicios = EXS.map((e, i) => ({ id: 'e' + i, g: e[0], nome: e[1], sr: e[2] || '3 × 12' }));
        }
        if (state.semana && typeof state.semana[0] === 'string') {
            state.semana = state.semana.map(x => x === 'des'
                ? { t: 'des' }
                : x === 'cam'
                    ? { t: 'a', id: 'cam', min: 30 }
                    : x === 'caml'
                        ? { t: 'a', id: 'cam', min: 45 }
                        : { t: 'f', id: x, min: 50 });
        }
        [['Antebraço', 'Rosca de punho'], ['Antebraço', 'Rosca inversa']].forEach(([g, n]) => {
            if (!state.exercicios.some(x => x.nome === n)) {
                state.exercicios.push({ id: FormatUtils.generateUid(), g, nome: n, sr: '3 × 12' });
            }
        });
        if (state.fichas) {
            Object.values(state.fichas).forEach(f => {
                f.min = f.min || 50;
                f.met = f.met || 3.5;
                if (f.ex) {
                    f.ex.forEach(e => {
                        if (e.n && !state.exercicios.some(x => x.nome === e.n)) {
                            state.exercicios.push({ id: FormatUtils.generateUid(), g: 'Outro', nome: e.n, sr: e.sr || '3 × 12' });
                        }
                    });
                }
            });
        }
    }
}
