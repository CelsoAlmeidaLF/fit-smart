import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LocalStorageFitSmartAdapter } from '../src/infrastructure/storage/LocalStorageFitSmartAdapter.js';
import { IndexedDbVaultStore } from '../src/infrastructure/storage/IndexedDbVaultStore.js';
import { CrossAppSyncEnvelope } from '../src/infrastructure/storage/CrossAppSyncEnvelope.js';

test('Fit Smart Storage: cofre AES-256-GCM em repouso e hidratação IndexedDB', async () => {
  const vault = new IndexedDbVaultStore();
  const adapter = new LocalStorageFitSmartAdapter('test-smart-vault', vault);
  const st = adapter.loadState();
  st.perfil.nome = 'Celso';
  st.perfil.meta = 74;
  adapter.saveState(st);

  await adapter.enableVaultEncryption('cofre-smart-99');
  assert.equal(adapter.isVaultEncrypted(), true);

  const adapter2 = new LocalStorageFitSmartAdapter('test-smart-vault', vault);
  const locked = await adapter2.hydrateFromIndexedDb();
  assert.equal(locked.locked, true);

  const unlocked = await adapter2.unlockVault('cofre-smart-99');
  assert.equal(unlocked.perfil.nome, 'Celso');
  assert.equal(unlocked.perfil.meta, 74);

  await adapter2.disableVaultEncryption();
  assert.equal(adapter2.isVaultEncrypted(), false);
});

test('Fit Smart CrossAppSyncEnvelope: importa treinos do Fit Força sem duplicar e exporta peso', async () => {
  const vault = new IndexedDbVaultStore();
  const adapter = new LocalStorageFitSmartAdapter('test-smart-sync', vault);
  const st = adapter.loadState();
  st.pesos = [{ id: 'p1', d: '2026-12-03', kg: 78.4 }];
  adapter.saveState(st);

  const exported = await adapter.exportCrossAppEnvelope();
  assert.equal(exported.source, 'fit-smart');
  assert.equal(exported.payload.weightKg, 78.4);

  const incoming = await CrossAppSyncEnvelope.create({
    source: 'fit-force',
    weightKg: 78.4,
    workouts: [{ id: 'w1', d: '2026-12-03', ts: 1700000000000, tipo: 'Musculação · Fit Força', min: 55, kcal: 340 }],
    passphrase: 'troca-segura'
  });

  const res1 = await adapter.importCrossAppEnvelope(incoming, 'troca-segura');
  assert.equal(res1.added, 1);
  const res2 = await adapter.importCrossAppEnvelope(incoming, 'troca-segura');
  assert.equal(res2.added, 0);
  assert.equal(res2.updated, 1);
  assert.equal(adapter.loadState().treinos.filter(t => t.id === 'ff-w1').length, 1);
});
