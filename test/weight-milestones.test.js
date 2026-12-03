import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WeightModel } from '../src/domain/models/WeightModel.js';
import { MilestoneModel } from '../src/domain/models/MilestoneModel.js';

test('WeightModel.validateKg - aceita 30 a 350 kg, com vírgula, e recusa o resto', () => {
  assert.deepEqual(WeightModel.validateKg('80,5'), { ok: true, kg: 80.5 });
  assert.equal(WeightModel.validateKg(30).ok, true);
  assert.equal(WeightModel.validateKg(350).ok, true);
  for (const ruim of [29.9, 350.1, 0, -80, '', 'abc', null, undefined, '8e1', NaN, Infinity]) {
    const r = WeightModel.validateKg(ruim);
    assert.equal(r.ok, false, String(ruim));
    assert.match(r.error, /30 e 350/);
  }
});

test('WeightModel.validateDate - formato real e sem futuro', () => {
  assert.equal(WeightModel.validateDate('2026-11-25', '2026-11-25').ok, true);
  assert.equal(WeightModel.validateDate('2026-11-26', '2026-11-25').ok, false);
  assert.equal(WeightModel.validateDate('', '2026-11-25').ok, false);
  assert.equal(WeightModel.validateDate('25/11/2026', '2026-11-25').ok, false);
});

test('WeightModel.upsert - mesmo dia substitui; dias diferentes somam; nada é mutado', () => {
  const orig = [{ id: 'a', d: '2026-11-20', kg: 90 }, { id: 'b', d: '2026-11-24', kg: 89 }];
  const r = WeightModel.upsert(orig, { id: 'c', d: '2026-11-24', kg: 88 });
  assert.deepEqual(r.map(x => x.kg), [90, 88]);
  assert.equal(orig.length, 2);
  assert.equal(WeightModel.upsert(orig, { id: 'd', d: '2026-11-25', kg: 87 }).length, 3);
});

test('WeightModel remove/restore - Desfazer devolve o item na mesma posição, sem duplicar', () => {
  const l = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  const r = WeightModel.removeById(l, 'b');
  assert.deepEqual(r.list.map(x => x.id), ['a', 'c']);
  assert.equal(r.index, 1);
  assert.equal(l.length, 3);
  const volta = WeightModel.restoreAt(r.list, r.removed, r.index);
  assert.deepEqual(volta.map(x => x.id), ['a', 'b', 'c']);
  assert.equal(WeightModel.restoreAt(volta, r.removed, r.index).length, 3);
  assert.equal(WeightModel.removeById(l, 'zz').removed, null);
});

test('MilestoneModel.list - um marco a cada 5 kg e a meta no fim', () => {
  assert.deepEqual(MilestoneModel.list(83, 72), [80, 75, 72]);
  assert.deepEqual(MilestoneModel.list(80, 75), [75]);
  assert.deepEqual(MilestoneModel.list(81.5, 70.5), [80, 75, 70.5]);
  assert.deepEqual(MilestoneModel.list(70, 80), []); // quem quer ganhar peso não tem marcos de perda
  assert.deepEqual(MilestoneModel.list('x', 80), []);
});

test('MilestoneModel.celebration - celebra uma vez, marca em mkOk e a meta vira "fim"', () => {
  const st = { perfil: { ini: 83, meta: 72 }, pesos: [{ kg: 83 }, { kg: 79.5 }], mkOk: [] };
  const c = MilestoneModel.celebration(st);
  assert.deepEqual(c.novos, [80]);
  assert.equal(c.marco, 80);
  assert.equal(c.fim, false);
  assert.equal(c.perdidos, 3.5);
  st.mkOk.push(...c.novos);
  assert.equal(MilestoneModel.celebration(st), null); // não repete
  st.pesos.push({ kg: 71.8 });
  const fim = MilestoneModel.celebration(st);
  assert.deepEqual(fim.novos, [75, 72]);
  assert.equal(fim.marco, 72);
  assert.equal(fim.fim, true);
});

test('MilestoneModel.journey - próximo marco, progresso e degraus', () => {
  const st = { perfil: { ini: 83, meta: 72 }, pesos: [{ kg: 83 }, { kg: 78 }], mkOk: [] };
  const j = MilestoneModel.journey(st, 78);
  assert.equal(j.next, 75);
  assert.equal(j.reached, 1);
  assert.equal(j.total, 3);
  assert.equal(j.remainingKg, 3);
  assert.deepEqual(j.window.map(w => w.status), ['ok', 'nx', 'fu']);
  assert.equal(j.window[2].isGoal, true);
  assert.ok(j.progressPct > 0 && j.progressPct < 100);
  const meta = MilestoneModel.journey({ perfil: { ini: 83, meta: 72 }, pesos: [{ kg: 71 }] }, 71);
  assert.equal(meta.next, null);
  assert.equal(meta.progressPct, 100);
  assert.equal(MilestoneModel.journey({ perfil: { ini: 70, meta: 80 }, pesos: [] }, 70), null);
});
