import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SecurityRecoveryService } from '../src/infrastructure/security/SecurityRecoveryService.js';
import { WeightModel } from '../src/domain/models/WeightModel.js';
import { BmrTdeeCalculatorModel } from '../src/domain/models/BmrTdeeCalculatorModel.js';
import { LocalStorageFitSmartAdapter } from '../src/infrastructure/storage/LocalStorageFitSmartAdapter.js';
import { IndexedDbVaultStore, VaultCipher } from '../src/infrastructure/storage/IndexedDbVaultStore.js';
import { HtmlSanitizer } from '../src/domain/utils/HtmlSanitizer.js';
import '../src/infrastructure/security/stk-pkt-pii-sanitizer.js';
const PiiSanitizer = globalThis.SystekPiiSanitizer;

test('Auditoria Segurança: SecurityRecoveryService rejeita 12 palavras BIP39 arbitrárias sem seedWords/seedHash', async () => {
  const wordlist = await SecurityRecoveryService.getWordlist();
  const fake12 = Array.from({ length: 12 }, () => wordlist[0]).join(' ');
  const resNoTarget = await SecurityRecoveryService.verifyRecoveryInput(fake12, undefined, undefined);
  assert.equal(resNoTarget.ok, false, 'Nunca deve aceitar palavras arbitrárias quando não há alvo configurado');

  const seed = await SecurityRecoveryService.generateSeed();
  const resValidByHashOnly = await SecurityRecoveryService.verifyRecoveryInput(seed.words.join(' '), seed.hash, []);
  assert.equal(resValidByHashOnly.ok, true, 'Palavras verdadeiras devem validar contra seedHash via BIP39');

  const wrongSeed = await SecurityRecoveryService.generateSeed();
  const resWrong = await SecurityRecoveryService.verifyRecoveryInput(wrongSeed.words.join(' '), seed.hash, []);
  assert.equal(resWrong.ok, false, 'Palavras de outra semente devem ser rejeitadas');
});

test('Auditoria Segurança: PiiSanitizer oculta o valor do segredo e preserva o nome da chave', () => {
  const out = PiiSanitizer.sanitizeString('url?token=segredoSuper123&pin=9988');
  assert.equal(out.includes('segredoSuper123'), false);
  assert.equal(out.includes('9988'), false);
  assert.ok(out.includes('token=[REDACTED]'));
  assert.ok(out.includes('pin=[REDACTED]'));
});

test('Auditoria Segurança: HtmlSanitizer.safeUrl bloqueia data:image/svg+xml e protocol-relative //', () => {
  assert.equal(HtmlSanitizer.safeUrl('data:image/svg+xml;base64,PHN2Zz4='), '#');
  assert.equal(HtmlSanitizer.safeUrl('//evil.example/payload.js'), '#');
  assert.equal(HtmlSanitizer.safeUrl('https://systekna.com.br'), 'https://systekna.com.br');
});

test('Auditoria Negócio: WeightModel.validateDate rejeita rollover 2026-02-31 e BmrTdeeCalculatorModel calcula idade local', () => {
  assert.equal(WeightModel.validateDate('2026-02-31', '2026-12-04').ok, false);
  assert.equal(WeightModel.validateDate('2026-02-28', '2026-12-04').ok, true);
  const age = BmrTdeeCalculatorModel.calculateAge('1990-12-04', new Date(2026, 11, 4));
  assert.equal(age, 36);
});

test('Auditoria Bug: wipeAllData limpa também o IndexedDB e VaultCipher suporta payloads > 80KB', async () => {
  const vault = new IndexedDbVaultStore();
  const adapter = new LocalStorageFitSmartAdapter('test-smart-wipe', vault);
  const st = adapter.loadState();
  st.perfil.nome = 'Teste Wipe';
  adapter.saveState(st);
  await adapter.flushVault();

  const before = await vault.loadRecord('test-smart-wipe');
  assert.equal(before.found, true);

  await adapter.wipeAllData();
  const after = await vault.loadRecord('test-smart-wipe');
  assert.equal(after.found, false);

  const big = { blob: 'A'.repeat(90000) };
  const enc = await VaultCipher.encryptJson(big, 'senha-forte', 10000);
  const dec = await VaultCipher.decryptJson(enc, 'senha-forte');
  assert.equal(dec.blob.length, 90000);
});
