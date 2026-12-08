import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { WeightModel } from '../src/domain/models/WeightModel.js';
import { DiaryShortcutsModel } from '../src/domain/models/DiaryShortcutsModel.js';
import { FoodEntryModel } from '../src/domain/models/FoodEntryModel.js';

test('WeightModel.movingAverage7d: suaviza picos de retenção hídrica na janela de 7 dias sem mutar entrada', () => {
  const input = [
    { id: '1', d: '2026-12-01', kg: 82.0 },
    { id: '2', d: '2026-12-02', kg: 81.8 },
    { id: '3', d: '2026-12-03', kg: 83.2 }, // pico de retenção
    { id: '4', d: '2026-12-04', kg: 81.6 },
    { id: '5', d: '2026-12-08', kg: 81.0 }  // janela [2026-12-02..2026-12-08]: exclui 2026-12-01!
  ];
  const snap = JSON.stringify(input);
  const res = WeightModel.movingAverage7d(input, 7);

  assert.equal(JSON.stringify(input), snap);
  assert.equal(res.length, 5);
  assert.equal(res[0].avg, 82.0);
  // Dia 3: média de (82.0 + 81.8 + 83.2) / 3 = 82.33
  assert.equal(res[2].avg, 82.33);
  // Dia 5 (08/12): janela 7d = 02/12..08/12 -> (81.8 + 83.2 + 81.6 + 81.0) / 4 = 81.9
  assert.equal(res[4].avg, 81.9);
});

test('WeightModel.smoothPath: gera curvas Bézier cúbicas válidas para 3+ pontos e fallback para 0/1/2 pontos', () => {
  assert.equal(WeightModel.smoothPath([]), '');
  assert.equal(WeightModel.smoothPath([[10, 20]]), 'M10.0 20.0');
  assert.equal(WeightModel.smoothPath([[10, 20], [50, 40]]), 'M10.0 20.0 L50.0 40.0');
  const curve = WeightModel.smoothPath([[0, 100], [50, 80], [100, 90], [150, 60]]);
  assert.ok(curve.startsWith('M0.0 100.0 C'));
  assert.ok(curve.includes('150.0 60.0'));
});

test('DiaryShortcutsModel.pickYesterdayMeal: prioriza refeição do horário atual e cai para a primeira de ontem', () => {
  const comidas = [
    { id: 'a', d: '2026-12-07', ref: 'Café da manhã', nome: 'Ovos', kcal: 280 },
    { id: 'b', d: '2026-12-07', ref: 'Almoço', nome: 'Frango', kcal: 540 },
    { id: 'c', d: '2026-12-06', ref: 'Jantar', nome: 'Sopa', kcal: 300 }
  ];

  const almoco = DiaryShortcutsModel.pickYesterdayMeal(comidas, '2026-12-08', 'Almoço');
  assert.equal(almoco.ref, 'Almoço');
  assert.equal(almoco.kcal, 540);

  const fallback = DiaryShortcutsModel.pickYesterdayMeal(comidas, '2026-12-08', 'Jantar');
  assert.equal(fallback.ref, 'Café da manhã');
  assert.equal(fallback.kcal, 280);

  const vazio = DiaryShortcutsModel.pickYesterdayMeal(comidas, '2026-12-10', 'Almoço');
  assert.equal(vazio, null);
});

test('Fit Smart index.html expõe #homeQuickBar e #chartLegend', () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('id="homeQuickBar"'));
  assert.ok(html.includes('id="chartLegend"'));
});

test('FoodEntryModel.defaultRef funciona com argumentos padrão (regressão v1.10.1)', () => {
  const ref = FoodEntryModel.defaultRef();
  assert.ok(DiaryShortcutsModel.REFEICOES.includes(ref));
  assert.equal(FoodEntryModel.defaultRef(8, DiaryShortcutsModel.REFEICOES), 'Café da manhã');
  assert.equal(FoodEntryModel.defaultRef(13, DiaryShortcutsModel.REFEICOES), 'Almoço');
  assert.equal(FoodEntryModel.defaultRef(16, DiaryShortcutsModel.REFEICOES), 'Lanche');
  assert.equal(FoodEntryModel.defaultRef(20, DiaryShortcutsModel.REFEICOES), 'Jantar');
});
