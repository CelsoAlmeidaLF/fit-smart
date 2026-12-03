import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BiometricsAdapter } from '../src/infrastructure/security/BiometricsAdapter.js';
import { PinGuardService } from '../src/application/services/PinGuardService.js';
import { PinLockPolicy } from '../src/domain/models/PinLockPolicy.js';

function makeMemoryStorage(initial = {}) {
  let state = structuredClone(initial);
  return {
    loadState: () => state,
    saveState: next => {
      state = structuredClone(next);
      return true;
    },
    raw: () => state
  };
}

test('Fit Smart BiometricsAdapter: gera PBKDF2-SHA256 com sal aleatório e valida PIN', async () => {
  const rec1 = await BiometricsAdapter.createPinRecord('4829', 10000);
  const rec2 = await BiometricsAdapter.createPinRecord('4829', 10000);
  assert.ok(rec1.startsWith('pbkdf2-sha256$10000$'));
  assert.notEqual(rec1, rec2);
  assert.equal(BiometricsAdapter.isLegacyPinRecord(rec1), false);
  assert.equal(await BiometricsAdapter.verifyPin('4829', rec1), true);
  assert.equal(await BiometricsAdapter.verifyPin('1111', rec1), false);
});

test('Fit Smart PinGuardService: migra automaticamente hash legado SHA-256 para PBKDF2 no primeiro login', async () => {
  const legacyHash = await BiometricsAdapter.hashPin('2580');
  assert.equal(BiometricsAdapter.isLegacyPinRecord(legacyHash), true);
  const storage = makeMemoryStorage({ pin: legacyHash, pinLen: 4 });

  const ok = await PinGuardService.check(storage, '2580');
  assert.equal(ok, true);
  const upgraded = storage.raw().pin;
  assert.ok(upgraded.startsWith('pbkdf2-sha256$600000$'));
  assert.equal(await BiometricsAdapter.verifyPin('2580', upgraded), true);
});

test('Fit Smart PinGuardService: migra automaticamente fallback legado btoa para PBKDF2', async () => {
  const legacyBtoa = btoa('fit:1357');
  const storage = makeMemoryStorage({ pin: legacyBtoa, pinLen: 4 });
  const ok = await PinGuardService.check(storage, '1357');
  assert.equal(ok, true);
  assert.ok(storage.raw().pin.startsWith('pbkdf2-sha256$'));
});

test('Fit Smart PinGuardService: aplica bloqueio temporário após 5 erros e reseta após acerto', async () => {
  const rec = await BiometricsAdapter.createPinRecord('9999', 10000);
  const storage = makeMemoryStorage({ pin: rec, pinLen: 4 });

  for (let i = 0; i < 4; i++) {
    assert.equal(await PinGuardService.check(storage, '0000'), false);
    assert.equal(PinGuardService.waitMessage(storage), '');
  }
  assert.equal(await PinGuardService.check(storage, '0000'), false);
  assert.match(PinGuardService.waitMessage(storage), /Muitas tentativas/);
  // Mesmo com o PIN correto durante o bloqueio, deve recusar
  assert.equal(await PinGuardService.check(storage, '9999'), false);

  // Simula expiração do bloqueio
  const st = storage.loadState();
  st.pinLockUntil = Date.now() - 1000;
  storage.saveState(st);
  assert.equal(await PinGuardService.check(storage, '9999'), true);
  PinGuardService.registerSuccess(storage);
  assert.equal(PinLockPolicy.attemptsLeft(storage.loadState()), 5);
});
