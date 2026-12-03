import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WorkoutSessionModel } from '../src/domain/models/WorkoutSessionModel.js';
import { StateTransactionService } from '../src/application/services/StateTransactionService.js';

const ficha = { nome: 'Ficha A', ex: [{ n: 'Leg press 45°', sr: '3 × 12' }, { n: 'Puxada frontal', sr: '3 × 12' }] };
const base = { ficha, today: '2026-11-25', id: 'T1', min: 50, kcal: 231, doneCount: 2 };

test('Concluir treino - grava cargas, histórico e registro do treino (caminho feliz)', () => {
  const r = WorkoutSessionModel.record({ ...base, loads: [{ index: 0, raw: '80' }, { index: 1, raw: '' }], cargas: {}, hcarga: {} });
  assert.equal(r.ok, true);
  assert.equal(r.cargas['Leg press 45°'], 80);
  assert.equal(r.cargas['Puxada frontal'], undefined);
  assert.deepEqual(r.hcarga['Leg press 45°'], [{ d: '2026-11-25', kg: 80, pr: 0 }]); // 1ª vez não é recorde
  assert.equal(r.prs.length, 0);
  assert.deepEqual(r.treino, { id: 'T1', d: '2026-11-25', tipo: 'Ficha A (2/2 exercícios)', ic: 'dumb', min: 50, kcal: 231 });
});

test('Concluir treino - detecta recorde só contra dias anteriores e aceita vírgula decimal', () => {
  const hcarga = { 'Leg press 45°': [{ d: '2026-11-20', kg: 60, pr: 0 }, { d: '2026-11-25', kg: 200, pr: 1 }] };
  const r = WorkoutSessionModel.record({ ...base, loads: [{ index: 0, raw: '62,5' }], cargas: { 'Leg press 45°': 200 }, hcarga });
  assert.equal(r.prs.length, 1);
  assert.deepEqual(r.prs[0], { nome: 'Leg press 45°', kg: 62.5, diff: 2.5 });
  // o lançamento de HOJE é substituído, não somado
  assert.deepEqual(r.hcarga['Leg press 45°'].map(h => h.kg), [60, 62.5]);
  const igual = WorkoutSessionModel.record({ ...base, loads: [{ index: 0, raw: '60' }], cargas: {}, hcarga });
  assert.equal(igual.prs.length, 0); // igualar não é recorde
});

test('Concluir treino - não muda os dados recebidos (sem estado fantasma)', () => {
  const cargas = { 'Leg press 45°': 50 };
  const hcarga = { 'Leg press 45°': [{ d: '2026-11-20', kg: 50, pr: 0 }] };
  const antes = JSON.stringify({ cargas, hcarga });
  WorkoutSessionModel.record({ ...base, loads: [{ index: 0, raw: '90' }], cargas, hcarga });
  assert.equal(JSON.stringify({ cargas, hcarga }), antes);
});

test('Concluir treino - recusa duração inválida e ficha inexistente; ignora carga inválida', () => {
  for (const min of [0, -5, NaN, 301]) {
    assert.equal(WorkoutSessionModel.record({ ...base, min, loads: [], cargas: {}, hcarga: {} }).ok, false);
  }
  assert.equal(WorkoutSessionModel.record({ ...base, ficha: null, loads: [], cargas: {}, hcarga: {} }).ok, false);
  const r = WorkoutSessionModel.record({ ...base, loads: [{ index: 0, raw: 'abc' }, { index: 1, raw: '-3' }, { index: 9, raw: '10' }], cargas: {}, hcarga: {} });
  assert.deepEqual(r.cargas, {});
});

test('StateTransactionService - sucesso devolve o novo estado e o original fica intacto', () => {
  let gravado = null;
  const tx = new StateTransactionService({ saveState: s => { gravado = s; return true; } });
  const atual = { treinos: [] };
  const r = tx.commit(atual, d => { d.treinos.push({ id: 1 }); });
  assert.equal(r.ok, true);
  assert.equal(r.state.treinos.length, 1);
  assert.equal(atual.treinos.length, 0);
  assert.equal(gravado, r.state);
});

test('StateTransactionService - falha de gravação ou exceção não alteram nada', () => {
  const atual = { hcarga: {}, n: 1 };
  const semEspaco = new StateTransactionService({ saveState: () => false });
  const r1 = semEspaco.commit(atual, d => { d.hcarga.x = [1]; });
  assert.equal(r1.ok, false);
  assert.equal(r1.reason, 'storage');
  assert.deepEqual(atual, { hcarga: {}, n: 1 });

  let chamou = false;
  const ok = new StateTransactionService({ saveState: () => { chamou = true; return true; } });
  const r2 = ok.commit(atual, () => { throw new Error('boom'); });
  assert.equal(r2.ok, false);
  assert.equal(r2.reason, 'mutator');
  assert.equal(chamou, false); // nem tentou gravar

  const r3 = ok.commit(atual, () => false);
  assert.equal(r3.reason, 'cancelled');
  assert.equal(chamou, false);
});
